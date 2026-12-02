// sync (#1452): the Sync app's door. handler.ts holds the actions; deps.ts is
// the supabase-js side. This file only serves it.
import { handle } from './handler.ts';
import { productionDeps } from './deps.ts';

Deno.serve((req) => handle(req, productionDeps()));
