/** True only in the single-file preview build, which has no address of its own to share. */
interface ImportMetaEnv {
  readonly VITE_LIVE_URL?: string;
}
declare const __PREVIEW__: boolean;
/** When this version was built, as an ISO time. */
declare const __BUILD__: string;
