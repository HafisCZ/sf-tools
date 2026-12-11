mod dialog;
mod launch;
mod package;
mod settings;
mod shell;
mod start;
mod steam;
mod vdf;

const NAME: &str = "SFTools";
const EXTENSION_FILE: &str = "sftools.dll";

pub fn run() {
    start::start();
}
