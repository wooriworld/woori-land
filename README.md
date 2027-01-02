# woori-land (woori-land)

## Install the dependencies

```bash
pnpm install
# or: yarn/npm/bun install
```

### Start the app in development mode (HMR, error reporting, etc.)

```bash
quasar dev
```

### 캐릭터 조종하기

링크 뒤에 `?user=michael` (남자) 이나 `?user=woori` (여자) 를 붙이면 그 캐릭터를 조종한다.
이름은 `src/game/player/characters.ts` 에 있다. 조종하는 사람이 없는 캐릭터는 스스로 생활한다.

### 함께 접속하기 (Supabase Realtime)

접속한 사람들의 캐릭터와 조명을 맞춘다. 테이블은 쓰지 않으며, 설정이 없으면 혼자 있는 것처럼 동작한다.
프로젝트 루트의 `.env` 에 적고, 배포용으로는 같은 이름의 GitHub Actions 변수(Variables)를 만든다.

```bash
QCLI_SUPABASE_URL=https://<project>.supabase.co
QCLI_SUPABASE_KEY=<publishable 또는 anon 키>
```

두 값은 브라우저에 공개된다. `service_role` 이나 secret 키는 넣지 않는다.

### Format & Lint the files

```bash
pnpm run lint
# or: yarn/npm/bun run lint
```

...or just check formatting & linting:

```bash
pnpm run lint:check
# or: yarn/npm/bun run lint:check
```

### Build the app for production

```bash
quasar build
```

### Customize the configuration

See [Configuring quasar.config.js](https://v2.quasar.dev/quasar-cli-vite/quasar-config-file).
