export default function Chapter({ about = false }: { about?: boolean }) {
  return <div className="th-heading">
    <span aria-hidden="true">{about ? '02 / ABOUT' : '01 / WORK'}</span>
    <h2 id={about ? 'th-about' : 'th-work'}>
      {about ? <>About <em>me</em></> : <>Selected <em>work</em></>}
    </h2>
  </div>;
}
