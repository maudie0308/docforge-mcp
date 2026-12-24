import { Actor } from 'apify';
import { createApp } from './mcp.js';
import { execute } from './execute.js';
import { actions, checkSize, InputError, type Action } from './schemas.js';

const env = process.env;
if (env.APIFY_META_ORIGIN === 'STANDBY' || env.MCP_SERVER_MODE === '1') {
  if (Actor.isAtHome()) await Actor.init();
  const port = Number(env.ACTOR_WEB_SERVER_PORT || env.APIFY_CONTAINER_PORT || 8080);
  const server = createApp().listen(port, () => console.log('DocForge listening on', server.address()));
  const stop = () =>
    server.close(async () => {
      if (Actor.isAtHome()) await Actor.exit();
    });
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
} else {
  await Actor.init();
  try {
    const input = await Actor.getInput<Record<string, unknown>>();
    checkSize(input);
    const action = input?.action as Action;
    if (!input || !actions.includes(action)) throw new InputError('Select a valid action');
    await execute(action, input[action] ?? input, true);
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    await Actor.exit({ exitCode: Number(process.exitCode ?? 0) });
  }
}
