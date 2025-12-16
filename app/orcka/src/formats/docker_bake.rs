use regex::Regex;
use serde::Deserialize;
use std::collections::HashMap;
use std::sync::OnceLock;

pub fn is_match(filename: &str) -> bool {
    static RE: OnceLock<Regex> = OnceLock::new();
    let re = RE.get_or_init(|| {
        Regex::new(
            r"(?x)
        ^docker\.hcl$ |
        ^docker-bake$ |
        ^.*docker-bake.*\.(hcl|json|ya?ml)$
    ",
        )
        .expect("Invalid regex")
    });

    re.is_match(filename)
}

#[derive(Debug, Deserialize)]
pub struct Bake {
    pub target: Option<HashMap<String, Target>>,
    pub group: Option<HashMap<String, Group>>,
}

#[derive(Debug, Deserialize)]
pub struct Target {
    pub inherits: Option<Vec<String>>,
    pub contexts: Option<HashMap<String, String>>,
}

#[derive(Debug, Deserialize)]
pub struct Group {
    pub targets: Option<Vec<String>>,
}

pub fn parse(content: &str) -> Result<Bake, hcl::Error> {
    hcl::from_str(content)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_docker_bake_matching() {
        let matching = vec![
            "docker.hcl",
            "docker-bake",
            "docker-bake.hcl",
            "docker-bake.yml",
            "docker-bake.yaml",
            "docker-bake.json",
            "docker-bake.regional.hcl",
            "docker-bake-dev.hcl",
            "dev-docker-bake.hcl",
            "docker-bake.sha.hcl",
        ];

        let non_matching = vec![
            "dockerfile",
            "makefile",
            "docker-bake.txt",
            "my-docker-bake.rs",
            "baker.hcl",
        ];

        for name in matching {
            assert!(is_match(name), "Expected '{}' to match", name);
        }

        for name in non_matching {
            assert!(!is_match(name), "Expected '{}' not to match", name);
        }
    }

    #[test]
    fn test_parse_bake() {
        let hcl = r#"
        target "default" {
            inherits = ["base"]
        }
        target "base" {
            contexts = {
                src = "target:src"
            }
        }
        group "all" {
            targets = ["default", "test"]
        }
        "#;

        let bake = parse(hcl).unwrap();
        let targets = bake.target.unwrap();

        assert!(targets.contains_key("default"));
        assert!(targets.contains_key("base"));

        let default_target = targets.get("default").unwrap();
        assert!(default_target
            .inherits
            .as_ref()
            .unwrap()
            .contains(&"base".to_string()));

        let groups = bake.group.unwrap();
        assert!(groups.contains_key("all"));
    }
}
