// A file:// course has no origin for on-demand Pages modules. Embed the complete router.
import { handle } from '../pages/full';
import { serveRequests } from '../pages/channel';

serveRequests(handle);
