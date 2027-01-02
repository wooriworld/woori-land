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

### Supabase (로그인과 함께 접속하기)

`accounts` 테이블에 있는 ID 로 로그인하고, Realtime 으로 접속한 사람들의 캐릭터와 조명을 맞춘다.
설정이 없으면 혼자 있는 것처럼 동작하며, 개발 서버에서는 `boy` 와 `girl` 로 로그인할 수 있다.

1. SQL Editor 에서 `supabase/migrations` 의 SQL 을 실행한다.
2. 로그인할 ID 를 소문자로 넣는다. 저장소가 공개되므로 실제 ID 는 코드에 적지 않는다.

```sql
insert into public.accounts (login_id, character) values ('<남자 ID>', 'boy'), ('<여자 ID>', 'girl');
```

`.env.example` 을 `.env` 로 복사해 값을 적고, 배포용으로는 같은 이름의 GitHub Actions 변수(Variables)를 만든다.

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
