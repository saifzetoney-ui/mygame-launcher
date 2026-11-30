# MyGame VIctory Runtime

A custom Windows compatibility runtime for AMD Radeon, based on [VIctory-MA](https://github.com/MahanYTT/VIctory-MA). Bring your own compatible Xbox Series game files.

1. Extract the Windows ZIP from [Releases](https://github.com/saifzetoney-ui/mygame-launcher/releases/latest).
2. Put your compatible game files in a `game` folder beside `victory.exe` and `Play-AMD.cmd`.
3. Double-click **`Play-AMD.cmd`**. You can also drag your `game_scarlett_master.exe` onto the script to use a different folder.

The AMD script starts with the Series S profile at 30 FPS, with DLSS and frame generation off and the ray-tracing structure builder disabled. Game files and vendor SDKs are supplied separately.

To build the runtime from source on Windows, run `cargo build --release --locked -p victory`. The output is `target/release/victory.exe`.

The runtime keeps its [GPL-3.0-or-later license](LICENSE) and upstream history. See the [original VIctory-MA documentation and credits](https://github.com/MahanYTT/VIctory-MA/tree/d9fed7dc6a32d3da4551be9a442522988e115875).
