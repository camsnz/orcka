# Bug Fixes: Containerd Detection & Frontend URLs

## Issue 1: False Containerd Warning ✅ FIXED

### Problem
When running `./orcka build` from `demos/example-plain-app`, it showed:
```
⚠️  containerd is not available. This may affect some advanced Docker features.
```

However, `docker version` showed containerd was available:
```
containerd:
  Version:          1.7.27
  GitCommit:        05044ec0a9a75232cad458027ca83437aae3f4da
```

### Root Cause
The `DockerEnvValidator` tried to run `containerd --version` directly, which fails on Docker Desktop for Mac where containerd is bundled inside Docker Desktop and not available as a standalone command in PATH.

### Solution
Updated `src/docker/environment/docker-env-validator.ts` to use a fallback strategy:
1. **Primary**: Try `containerd --version` (works on Linux)
2. **Fallback**: Parse containerd info from `docker version` output (works on Docker Desktop)

### Code Changes
```typescript
// Now parses containerd from docker version output when direct command fails
const dockerVersionOutput = execSync("docker version", ...);
// Look for "containerd:" section and extract Version field
```

### Verification
```bash
cd demos/example-plain-app
../../bin/orcka.cjs build

# Should no longer show containerd warning
# Should show: ✅ Docker build completed successfully
```

---

## Issue 2: Frontend Using Docker Service Names ✅ FIXED

### Problem
When accessing `http://localhost:4173/` in the browser after `./orcka up`:
- The web app tried to connect to `http://audit-engine:8080/info`
- The web app tried to connect to `http://invoice-api:8000/info`
- These are Docker service names that only work inside the Docker network
- The browser (running on host) doesn't know about these names

### Root Cause
The `docker-compose.yml` hardcoded Docker service names as build arguments:
```yaml
ledger-portal:
  build:
    args:
      VITE_AUDIT_ENGINE_URL: http://audit-engine:8080/info  # ❌ Docker name
      VITE_INVOICE_API_URL: http://invoice-api:8000/info     # ❌ Docker name
```

These build args are embedded into the Vite frontend at build time. Since the frontend runs in the browser on the host machine, it needs to use `localhost`, not Docker service names.

### Solution
Updated `demos/example-plain-app/docker-compose.yml` to use `localhost`:
```yaml
ledger-portal:
  build:
    args:
      VITE_AUDIT_ENGINE_URL: http://localhost:8080/info  # ✅ Host accessible
      VITE_INVOICE_API_URL: http://localhost:8000/info    # ✅ Host accessible
```

### Why This Works
- The backend services expose ports to the host: `8080:8080` and `8000:8000`
- The browser runs on the host and can access `localhost:8080` and `localhost:8000`
- The frontend is built with these URLs embedded via Vite environment variables

### Verification
```bash
cd demos/example-plain-app

# Rebuild with new URLs
../../bin/orcka.cjs build

# Start services
../../bin/orcka.cjs up

# Open browser to http://localhost:4173/
# Click "Fetch service info" buttons
# Should successfully load data from both backends ✅
```

---

## Architecture Notes

### Why Docker Service Names Don't Work in Browser

**Inside Docker Network:**
```
Container A → http://container-b:8080 → ✅ Works
  (Docker DNS resolves container-b)
```

**From Browser (Host):**
```
Browser → http://container-b:8080 → ❌ DNS fails
  (Host doesn't know about Docker service names)

Browser → http://localhost:8080 → ✅ Works
  (Port is exposed to host)
```

### When to Use Each

| Environment | Use Docker Names | Use localhost |
|-------------|------------------|---------------|
| Backend → Backend | ✅ Yes | ❌ No |
| Frontend (SSR) → Backend | ✅ Yes | ❌ No |
| Browser → Backend | ❌ No | ✅ Yes |
| Frontend Build Args | ❌ No | ✅ Yes |

### Alternative Solutions

If you need dynamic service discovery, consider:

1. **Nginx Proxy in Docker Network:**
   - Browser → `localhost:80` → Nginx → Docker services
   - Nginx can use Docker service names

2. **Environment-specific builds:**
   ```yaml
   args:
     VITE_API_URL: ${API_URL:-http://localhost:8080}
   ```

3. **Runtime configuration:**
   - Load API URLs from `/config.json` at runtime
   - Not embedded at build time

---

## Testing Checklist

- [x] Unit tests pass
- [x] TypeScript compiles
- [x] No containerd warning on `./orcka build`
- [ ] Frontend successfully connects to backends in browser
- [ ] No CORS errors in browser console

## Related Files

- `src/docker/environment/docker-env-validator.ts` - Containerd detection
- `demos/example-plain-app/docker-compose.yml` - Frontend build args
- `demos/example-plain-app/typescript-react-web/src/App.tsx` - Frontend URL usage
