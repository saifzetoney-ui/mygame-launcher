//! Resolve memory presets once, before streaming or pipeline workers start.

use std::collections::BTreeMap;
use std::io::{ErrorKind, Write};
use std::path::Path;

const GIB: u64 = 1 << 30;
const DEFAULT_INI: &str = "[Performance]\r\n; Auto detects system RAM and dedicated VRAM on each launch.\r\n; Choices: Auto, Low_8GB, Medium_12GB, High_16GB+\r\nPreset=Auto\r\n";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Preset {
    Low,
    Medium,
    High,
}

impl Preset {
    fn detect(ram: u64, dedicated: u64) -> Self {
        if ram < 24 * GIB || dedicated <= 8 * GIB {
            Self::Low
        } else if ram < 30 * GIB || dedicated < 16 * GIB {
            Self::Medium
        } else {
            Self::High
        }
    }

    fn name(self) -> &'static str {
        match self {
            Self::Low => "Low_8GB",
            Self::Medium => "Medium_12GB",
            Self::High => "High_16GB+",
        }
    }
}

fn read_preset(ini: &str) -> Option<Preset> {
    let mut performance = false;
    for line in ini.trim_start_matches('\u{feff}').lines().map(str::trim) {
        if let Some(section) = line.strip_prefix('[').and_then(|line| line.strip_suffix(']')) {
            performance = section.eq_ignore_ascii_case("Performance");
        }
        if performance
            && let Some((key, value)) = line.split_once('=')
            && key.trim().eq_ignore_ascii_case("Preset")
        {
            let value = value.split(';').next().unwrap_or_default().trim();
            return [Preset::Low, Preset::Medium, Preset::High]
                .into_iter()
                .find(|preset| preset.name().eq_ignore_ascii_case(value));
        }
    }
    None
}

pub(super) fn apply(home: &Path, switches: &mut BTreeMap<String, String>) {
    let path = home.join("config.ini");
    match std::fs::OpenOptions::new().write(true).create_new(true).open(&path) {
        Ok(mut file) => {
            if let Err(error) = file.write_all(DEFAULT_INI.as_bytes()) {
                eprintln!("Could not write {}: {error}", path.display());
            }
        }
        Err(error) if error.kind() == ErrorKind::AlreadyExists => {}
        Err(error) => eprintln!("Could not create {}: {error}", path.display()),
    }
    let ram = victory_hle::streamline::system_ram().unwrap_or_default();
    let dedicated = victory_hle::streamline::adapter_dedicated_memory().unwrap_or_default();
    let preset = std::fs::read_to_string(&path).ok().as_deref().and_then(read_preset)
        .unwrap_or_else(|| Preset::detect(ram, dedicated));
    let logical = std::thread::available_parallelism().map_or(2, |count| count.get());
    let cores = victory_hle::streamline::physical_cores().unwrap_or(logical).min(logical);
    let background = cores.saturating_sub(2);
    let (staging, decompression_spares, pipeline_cap) = match preset {
        Preset::Low => (128, 96, 2),
        Preset::Medium => (192, 128, 3),
        Preset::High => (256, 256, 6),
    };
    let pipeline = (background / 2).clamp(1, pipeline_cap);
    let streaming = background.saturating_sub(pipeline).clamp(1, pipeline_cap);
    for (name, value) in [
        ("VICTORY_UPLOAD_POOL_MB", staging),
        ("VICTORY_DSTORAGE_BUFFER_BUDGET", decompression_spares),
        ("VICTORY_PIPELINE_WORKERS", pipeline),
        ("VICTORY_DSTORAGE_WORKERS", streaming),
    ] {
        switches.entry(name.to_owned()).or_insert_with(|| value.to_string());
    }
    println!(
        "Performance preset {} ({} MiB RAM, {} MiB dedicated VRAM, {} cores) from {}",
        preset.name(), ram >> 20, dedicated >> 20, cores, path.display(),
    );
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn preset_uses_the_tighter_memory_constraint() {
        assert_eq!(Preset::detect(16 * GIB, 16 * GIB), Preset::Low);
        assert_eq!(Preset::detect(32 * GIB, 8 * GIB), Preset::Low);
        assert_eq!(Preset::detect(32 * GIB, 12 * GIB), Preset::Medium);
        assert_eq!(Preset::detect(32 * GIB, 16 * GIB), Preset::High);
        assert_eq!(Preset::detect(32 * GIB, 0), Preset::Low);
    }

    #[test]
    fn preset_reads_only_the_performance_section_and_accepts_auto() {
        assert_eq!(read_preset(DEFAULT_INI), None);
        assert_eq!(read_preset("[Other]\nPreset=High_16GB+"), None);
        assert_eq!(read_preset("\u{feff}[Performance]\r\nPreset=medium_12gb ; override"), Some(Preset::Medium));
    }

    #[test]
    fn startup_creates_ini_and_keeps_user_overrides() {
        let home = tempfile::tempdir().unwrap();
        let path = home.path().join("config.ini");
        let mut switches = BTreeMap::new();
        apply(home.path(), &mut switches);
        assert_eq!(std::fs::read_to_string(&path).unwrap(), DEFAULT_INI);

        let chosen = "[Performance]\nPreset=Low_8GB\n";
        std::fs::write(&path, chosen).unwrap();
        switches.clear();
        switches.insert("VICTORY_PIPELINE_WORKERS".into(), "5".into());
        apply(home.path(), &mut switches);
        assert_eq!(&switches["VICTORY_PIPELINE_WORKERS"], "5");
        assert_eq!(&switches["VICTORY_UPLOAD_POOL_MB"], "128");
        assert_eq!(&switches["VICTORY_DSTORAGE_BUFFER_BUDGET"], "96");
        assert_eq!(std::fs::read_to_string(path).unwrap(), chosen);
    }
}
