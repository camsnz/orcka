## Orcka: Target Behaviour
In this folder are scripts that have worked together in another project to manage
 - defining precalc for services/targets
 - defining combined bake/compose hcl/yml configs
 - precaculating TAGs
 - execute build with calculated TAG values
 - run compose with calculated TAGs to enforce
   running bake-built images, and force that
   with pull_policy overrides when compose
   misbehaves.

The scripts combined in sequence.sh represent the behaviour intended for the orcka tool.

## Future features
 - print-ascii tree: orcka calculate --ascii
  - stdout ascii tree similar to [print-baked-tree.sh](print-baked-tree.sh)

 - orcka: when sha file expected but not specified, search for one of (in current directory):
  - orcka.yaml
  - orcka.yml
  - orcka.hcl
  - docker-sha.yaml
  - docker-sha.yml
  - docker-sha.hcl

 - orcka build --file some-random-orcka.yml
 - orcka build
 
 - orcka up --build
  - validate for: bake.hcl files, compose files, Dockerfiles
  - validate for: docker versions, docker buildx features, docker is running
  - build?
    - bake for target...
    --extra-bake 
    --extra-compose 
  - up/run
    --extra-bake 
    --extra-compose 
  - down/stop
    --extra-bake 
    --extra-compose 


```
# check for docker buildx/bake, and containerd
	./ci/cmd/check-docker-versions.sh
# precalculate base image tags
	./ci/cmd/orcka.cjs calculate --file ci/docker/docker-sha.yaml
# build all images
	./ci/cmd/bake-for-target.sh --env local \
															--target local-dev-images \
															--options "${BUILD_OPTIONAL} --file docker-bake.sha.hcl --allow=fs.read=../q"
# self-describe image inheritance
	./ci/cmd/print-baked-tree.sh

```