// 轮询 EAS 构建状态，直到 FINISHED/ERRORED 退出并打印 artifactUrl
// 用法：EXPO_TOKEN=<token> node poll_build.js <build-id>
// 注意：token 只从环境变量读取，绝不硬编码到代码里。
const { execSync } = require('child_process');
const TOKEN = process.env.EXPO_TOKEN;
const BUILD_ID = process.argv[2];
const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

if (!TOKEN) {
  console.error('缺少 EXPO_TOKEN 环境变量：EXPO_TOKEN=<token> node poll_build.js <build-id>');
  process.exit(2);
}
if (!BUILD_ID) {
  console.error('缺少 build id 参数：node poll_build.js <build-id>');
  process.exit(2);
}

const TARGETS = ['FINISHED', 'ERRORED', 'CANCELED'];
let attempts = 0;
const MAX_ATTEMPTS = 40; // 40 * 90s ≈ 60min

function check() {
  try {
    const out = execSync(
      `${NPX} eas-cli build:view ${BUILD_ID} --json`,
      { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], cwd: __dirname, timeout: 60000, env: { ...process.env, EXPO_TOKEN: TOKEN } }
    );
    const json = out.slice(out.indexOf('{')).trim();
    const d = JSON.parse(json);
    const status = d.status;
    console.log(`[poll] attempt=${attempts} status=${status}`);
    if (TARGETS.includes(status)) {
      console.log(`RESULT status=${status}`);
      if (status === 'FINISHED') {
        const url = (d.artifacts && d.artifacts.buildUrl) || d.artifactUrl || '';
        console.log('ARTIFACT_URL=' + url);
      }
      if (d.error && d.error.message) console.log('BUILD_ERROR=' + d.error.message);
      process.exit(0);
    }
  } catch (e) {
    console.log(`[poll] attempt=${attempts} error=${e.message.slice(0, 200)}`);
  }
  attempts++;
  if (attempts >= MAX_ATTEMPTS) {
    console.log('RESULT TIMEOUT');
    process.exit(1);
  }
  setTimeout(check, 90 * 1000);
}

check();
