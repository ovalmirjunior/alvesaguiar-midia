// reel-13o-lino3d r3 · Remotion config. Static files (scaled clips, fonts) live in ../work/r3/static (made by tools/prep.py).
import path from 'node:path';
import {Config} from '@remotion/cli/config';

Config.setEntryPoint('./src/index.ts');
Config.setPublicDir(path.join(process.cwd(), '..', 'work', 'r3', 'static'));
Config.setVideoImageFormat('png');
Config.setCodec('h264');
Config.setCrf(16);
Config.setPixelFormat('yuv420p');
Config.setColorSpace('bt709');
Config.setOverwriteOutput(false);
