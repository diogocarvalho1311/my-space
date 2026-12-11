/** Compass symbol shared with the browser favicon: direction for time, tasks and money. */
export function BrandMark({className=''}:{className?:string}) {
  return <img className={`workspace-mark ${className}`} src="/icon.svg" width="40" height="40" alt="" aria-hidden="true"/>;
}
