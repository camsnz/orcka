use regex::Regex;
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
}
