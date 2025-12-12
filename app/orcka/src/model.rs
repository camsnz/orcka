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
        };

        if !is_dir {
            node.check_docker_status();
        }
        node
    }

    fn check_docker_status(&mut self) {
        if self.is_dir {
            return;
        }
        let name = self.name.as_str();
        // Case insensitive? Requirements don't specify, but Docker is often case-sensitive on Linux, insensitive on Mac/Windows.
        // Orcka is likely for devs, safe to assume mostly standard casing, but user said "name variations".
        // I will use case-insensitive matching for robustness.
        let lower_name = name.to_lowercase();
        let name = lower_name.as_str();

        // 1. Dockerfile variations
        // Dockerfile, *.Dockerfile, Dockerfile.*, *.Dockerfile.*
        // Examples: Dockerfile, nginx.Dockerfile, nginx.Dockerfile.nginx
        if name.contains("dockerfile") {
            self.is_docker_related = true;
            return;
        }

        // 2. Compose variations
        // docker-compose*.yml, docker-compose*.yaml, compose.yml, compose.yaml
        if (name.starts_with("docker-compose") || name == "compose.yml" || name == "compose.yaml")
            && (name.ends_with(".yml") || name.ends_with(".yaml"))
        {
            self.is_docker_related = true;
            return;
        }
        
        // 3. Bake variations
        // docker.hcl, docker-bake*.hcl
        if (name == "docker.hcl" || name.starts_with("docker-bake")) && name.ends_with(".hcl") {
            self.is_docker_related = true;
            return;
        }
        
        // 4. Orcka specific
        // docker-orcka.yaml, orcka.yaml
        if name == "docker-orcka.yaml" || name == "orcka.yaml" {
             self.is_docker_related = true;
             return;
        }

        // 5. SHA variations
        // docker-sha*.yml, docker-sha*.yaml
        if name.starts_with("docker-sha") && (name.ends_with(".yml") || name.ends_with(".yaml")) {
            self.is_docker_related = true;
            return;
        }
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
        };
        node.check_docker_status();
        node.is_docker_related
    }

    #[test]
    fn test_docker_matches() {
        // HCL
        assert!(check_file("docker.hcl"));
        assert!(check_file("docker-bake.hcl"));
        assert!(check_file("docker-bake.regional.hcl"));
        assert!(check_file("docker-bake.sha.hcl"));
        
        // Compose
        assert!(check_file("docker-compose-modified.yml"));
        assert!(check_file("docker-compose.orcka.override.yml"));
        assert!(check_file("docker-compose.yml"));
        assert!(check_file("compose.yml"));
        assert!(check_file("compose.yaml"));
        
        // Orcka
        assert!(check_file("docker-orcka.yaml"));
        assert!(check_file("orcka.yaml"));
        
        // SHAs
        assert!(check_file("docker-sha-invalid.yml"));
        assert!(check_file("docker-sha-skip-calculate.yml"));
        assert!(check_file("docker-sha.yaml"));
        
        // Dockerfile
        assert!(check_file("Dockerfile"));
        assert!(check_file("nginx.Dockerfile"));
        assert!(check_file("nginx.Dockerfile.nginx"));
    }
    
    #[test]
    fn test_non_matches() {
        assert!(!check_file("random.txt"));
        assert!(!check_file("docker-something-else.txt"));
        assert!(!check_file("my-image.png"));
    }
}
