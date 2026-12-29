import { remote } from './manifest';
// A file link would contain the owner's profile and would be unusable on another machine.
export default function WebCopy({ path }: { path: string }) {
  return path.startsWith('/') ? (
    <a className="mt-link" href={remote + path} rel="noreferrer" target="_blank">
      Открыть на сайте ↗
    </a>
  ) : null;
}
