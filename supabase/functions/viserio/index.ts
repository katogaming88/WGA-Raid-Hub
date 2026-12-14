// viserio (#1514): sends a team's roster to Viserio. handler.ts holds the
// gate and the actions, viserio.ts the API and the send, deps.ts the
// supabase-js side. This file only serves it.
import { handle } from './handler.ts';
import { productionDeps } from './deps.ts';

Deno.serve((req) => handle(req, productionDeps()));
