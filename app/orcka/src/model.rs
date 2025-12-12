use std::cmp::Ordering;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone)]
pub struct FileSystemNode {
    #[allow(dead_code)]
    pub path: PathBuf,
    pub name: String,
    pub is_dir: bool,
    pub children: Vec<FileSystemNode>,
    pub is_docker_related: bool,
    pub contains_docker_related: bool,
    pub expanded: bool,
    pub is_service: bool,
    pub services_loaded: bool,
}

impl FileSystemNode {
    pub fn new(path: PathBuf, is_dir: bool) -> Self {
        let name = path
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .into_owned();

        let mut node = Self {
            path,
            name: name.clone(),
            is_dir,
            children: Vec::new(),
            is_docker_related: false,
            contains_docker_related: false,
            expanded: false,
            is_service: false,
            services_loaded: false,
        };

        if !is_dir {
            node.check_docker_status();
        }
        node
    }

    pub fn new_service(name: String) -> Self {
        Self {
            path: PathBuf::new(), // Services don't have a real path
            name,
            is_dir: false, // Acts like a leaf
            children: Vec::new(),
            is_docker_related: true, // Services are docker related
            contains_docker_related: false,
            expanded: false,
            is_service: true,
            services_loaded: true,
        }
    }

    fn check_docker_status(&mut self) {
        if self.is_dir {
            return;
        }
        let name = self.name.as_str();
        let lower_name = name.to_lowercase();
        let name = lower_name.as_str();

        if name.contains("dockerfile") {
            self.is_docker_related = true;
            return;
        }

        if (name.starts_with("docker-compose") || name == "compose.yml" || name == "compose.yaml")
            && (name.ends_with(".yml") || name.ends_with(".yaml"))
        {
            self.is_docker_related = true;
            return;
        }
        
        if (name == "docker.hcl" || name.starts_with("docker-bake")) && name.ends_with(".hcl") {
            self.is_docker_related = true;
            return;
        }
        
        if name == "docker-orcka.yaml" || name == "orcka.yaml" {
             self.is_docker_related = true;
             return;
        }

        if name.starts_with("docker-sha") && (name.ends_with(".yml") || name.ends_with(".yaml")) {
            self.is_docker_related = true;
            return;
        }
    }

    pub fn load_services(&mut self) {
        if self.services_loaded || self.is_dir || !self.is_docker_related {
            return;
        }
        
        // Only load for compose-like files
        let lower = self.name.to_lowercase();
        if !lower.contains("compose") && !lower.contains("orcka") && lower != "compose.yml" && lower != "compose.yaml" {
             // Maybe support bake files later?
             return;
        }
        
        if let Ok(content) = fs::read_to_string(&self.path) {
            if let Ok(yaml) = serde_yaml::from_str::<serde_yaml::Value>(&content) {
                if let Some(services) = yaml.get("services").and_then(|v| v.as_mapping()) {
                    for (k, _) in services {
                        if let Some(name) = k.as_str() {
                            let service_node = Self::new_service(name.to_string());
                            self.children.push(service_node);
                        }
                    }
                    // Sort services
                    self.children.sort_by(|a, b| a.name.cmp(&b.name));
                }
            }
        }
        self.services_loaded = true;
    }
}

// Implement TreeNode trait for use with generic tree component
use crate::tree::TreeNode;

impl TreeNode for FileSystemNode {
    fn name(&self) -> &str {
        &self.name
    }

    fn is_expandable(&self) -> bool {
        // Directories can always expand
        // Docker-related files (compose) can expand to show services
        self.is_dir || (self.is_docker_related && !self.is_service)
    }

    fn is_expanded(&self) -> bool {
        self.expanded
    }

    fn set_expanded(&mut self, expanded: bool) {
        self.expanded = expanded;
    }

    fn children(&self) -> &[Self] {
        &self.children
    }

    fn children_mut(&mut self) -> &mut Vec<Self> {
        &mut self.children
    }
}

pub fn scan_directory(path: &Path) -> io::Result<FileSystemNode> {
    let mut root = FileSystemNode::new(path.to_path_buf(), true);

    match fs::read_dir(path) {
        Ok(entries) => {
            for entry in entries {
                let entry = entry?;
                let path = entry.path();
                let is_dir = path.is_dir();

                let child = if is_dir {
                    scan_directory(&path)?
                } else {
                    FileSystemNode::new(path, false)
                };

                if child.is_docker_related || child.contains_docker_related {
                    root.contains_docker_related = true;
                }

                root.children.push(child);
            }
        }
        Err(_) => {}
    }

    root.children.sort_by(|a, b| match (a.is_dir, b.is_dir) {
        (true, false) => Ordering::Less,
        (false, true) => Ordering::Greater,
        _ => a.name.cmp(&b.name),
    });

    Ok(root)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn check_file(name: &str) -> bool {
        let mut node = FileSystemNode {
            path: PathBuf::from(name),
            name: name.to_string(),
            is_dir: false,
            children: vec![],
            is_docker_related: false,
            contains_docker_related: false,
            expanded: false,
            is_service: false,
            services_loaded: false,
        };
        node.check_docker_status();
        node.is_docker_related
    }

    #[test]
    fn test_docker_matches() {
        assert!(check_file("docker.hcl"));
        assert!(check_file("compose.yml"));
        assert!(check_file("Dockerfile"));
    }
}
