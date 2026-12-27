// larper67 native shell — config-only scaffold. No custom commands yet;
// the console (apps/web) is served straight from frontendDist. CI builds
// this via tauri-apps/tauri-action (see .github/workflows/native.yml) —
// there is no local Rust toolchain in this dev environment.

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running larper67 native shell");
}
