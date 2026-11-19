import {createReadStream} from 'node:fs';
import {lstat} from 'node:fs/promises';
import {resolve} from 'node:path';
import type {Plugin} from 'vite';
import {sceneOneModels} from '../shared/scene-one-preview-models';

const route = '/__scene-one-private/';
const models = sceneOneModels.map(name => name + '.glb');
const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

async function modelFile(path: string) {
  const stat = await lstat(path).catch(() => null);
  return stat?.isFile() ? stat : null;
}

export function privateSceneOnePreview(): Plugin {
  return {
    name: 'echoes-private-scene-one-preview',
    apply: 'serve',
    configureServer(server) {
      if (process.env.ECHOES_SCENE_ONE_PREVIEW !== '1') return;
      if (server.config.server.host !== '127.0.0.1') {
        throw new Error('The private Scene 1 preview requires --host 127.0.0.1.');
      }
      const directory = resolve(server.config.root, '..', 'echoes-below-scene1-private');
      server.middlewares.use(route, async (req, res) => {
        const path = req.url?.split('?')[0];
        const name = models.find(model => path === '/' + model);
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
        if (!loopback.has(req.socket.remoteAddress ?? '') ||
            !/^127\.0\.0\.1(?::\d+)?$/.test(req.headers.host ?? '') ||
            (req.method !== 'GET' && req.method !== 'HEAD')) {
          res.statusCode = 403;
          res.end();
          return;
        }
        if (path === '/available.json') {
          const available = await Promise.all(models.map(async model =>
            await modelFile(resolve(directory, model)) ? model : null));
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(available.filter(Boolean)));
          return;
        }
        const file = name && resolve(directory, name);
        const stat = file && await modelFile(file);
        if (!file || !stat) {
          res.statusCode = 404;
          res.end();
          return;
        }
        res.setHeader('Content-Type', 'model/gltf-binary');
        res.setHeader('Content-Length', stat.size);
        if (req.method === 'HEAD') return res.end();
        const stream = createReadStream(file);
        res.on('close', () => stream.destroy());
        stream.on('error', () => res.destroy());
        stream.pipe(res);
      });
    },
  };
}
