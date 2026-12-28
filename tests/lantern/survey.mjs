import {readFileSync} from 'node:fs'
import {maps} from '../../src/lantern/atlas.js'
import {names} from '../../src/lantern/studio.js'
export const docs=Object.fromEntries(['Atoll','Model',...names,...maps].map(n=>[n,readFileSync(new URL('../../src/lantern/factories/'+n+'.nexus',import.meta.url),'utf8')]))
