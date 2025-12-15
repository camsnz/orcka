#![allow(dead_code)]
//! Icon constants using emoji characters for consistent visual indicators.

/// Docker-related icons
pub mod docker {
    /// Whale emoji for Docker containers/files
    pub const WHALE: &str = "🐳";
    /// Package for Docker images
    pub const IMAGE: &str = "📦";
    /// Ship for Docker compose/orchestration
    pub const SHIP: &str = "🚢";
}

/// Service-related icons
pub mod service {
    /// Gear for services
    pub const GEAR: &str = "⚙️";
    /// Running service indicator
    pub const RUNNING: &str = "▶️";
    /// Stopped service indicator
    pub const STOPPED: &str = "⏹️";
    /// Warning/error indicator
    pub const WARNING: &str = "⚠️";
}

/// File system icons
pub mod fs {
    /// Folder/directory
    pub const FOLDER: &str = "📁";
    /// Open folder
    pub const FOLDER_OPEN: &str = "📂";
    /// Generic file
    pub const FILE: &str = "📄";
    /// Configuration file
    pub const CONFIG: &str = "⚙️";
    /// YAML file
    pub const YAML: &str = "📝";
}

/// Navigation icons
pub mod nav {
    /// Parent directory (up arrow)
    pub const PARENT: &str = "⬆️";
    /// Expanded tree node
    pub const EXPANDED: &str = "▼";
    /// Collapsed tree node
    pub const COLLAPSED: &str = "▶";
    /// Leaf node (no children)
    pub const LEAF: &str = "  ";
}

/// Status icons
pub mod status {
    /// Success/OK
    pub const SUCCESS: &str = "✅";
    /// Error/failure
    pub const ERROR: &str = "❌";
    /// Warning
    pub const WARNING: &str = "⚠️";
    /// Info
    pub const INFO: &str = "ℹ️";
    /// Loading/in progress
    pub const LOADING: &str = "⏳";
}
