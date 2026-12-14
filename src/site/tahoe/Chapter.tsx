// The horizon meets the rule beside each chapter. The sun follows the sky in the hero.
export default function Chapter({ about = false }: { about?: boolean }) {
  const trees = about
    ? [[28,15],[33,23],[39,12],[191,21],[199,33],[207,22]]
    : [[33,18],[40,24],[47,15],[188,27],[196,37],[205,23],[213,31],[221,18]];
  return <h2 className="th-heading" id={about ? 'th-about' : 'th-work'}>
    <span>{about ? <>About <em>me</em></> : <>Selected <em>work</em></>}</span>
    <svg viewBox="0 0 232 76" aria-hidden="true" fill="currentColor">
      {about ? <>
        <g className="th-setting" transform="translate(-72 11)">
          <circle cx="147" cy="35" r="18" fill="#ed793c"/>
          <path d="M153 19a18 18 0 1 0 11 22 18 18 0 0 1-11-22Z"/>
        </g>
        <path d="M0 66h231l-44-4-17-3-19 2-9 3-39 1-18-3-19 1-8-2-15 1-25 3Zm94 4 55-2 22 2Zm16 4 23-2 10 2Zm-73-4 37-2-10 2Zm140 1 33-2-9 2Z"/>
        <path d="M128 6v49H98Q120 39 128 6Zm4 7 20 41h-20q6-17 0-41ZM94 57h61l-8 6h-44Zm36-45V4l14 5Z"/>
        <g fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
          <path d="M16 64q22-1 47-12l6 2 13-5 18 7m56-1 14-8 10 4 11-3 29 16M159 25l7 3q3-4 8-4m-4-7 5 2 5-4"/>
        </g>
      </> : <>
        <g className="th-setting">
          <circle cx="147" cy="35" r="23" fill="#ed793c"/>
          <path d="M153 13a23 23 0 1 0 16 30 22 22 0 0 1-16-30Z"/>
        </g>
        <path fill="var(--paper)" d="m1 66 25-3 27-12 12 1 17-16 10 2 19-20 11 10 5 1 20 20 8-4 9 3 9-9 29 20 29 7v10H0Z"/>
        <path d="M0 66h22l18-2 16-8 7 2 14-14 5-7 5 6 4-1-6 7 12-10 14-20-4 12-4 3-1 6-7 7 14-9-6 11 10-9 6 5-6-16 10 10 5 1-3-5 18 15-14-7-5 3 7 4 7 2-3 1-14-2-20 6 14-1 29 3 13 3 21-1-19-3-9-5 5-6 8 3 10-11-2 8-7 7 10-4 4 3 7 1 15 7 15 4 16 1H120l-14-1-5-2-28 1-13 2H0Zm64 4 62-2 12 2Zm35 4 29-2-7 2Zm50-3 38-2-7 2Zm-108 1 30-3-11 3Z"/>
        <g fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round">
          <path d="m1 66 25-3 27-12 12 1 17-16 10 2 19-20 11 10 5 1 20 20 8-4 9 3 9-9 29 20 29 7M74 53l-5 6 18-11-7 7 11-3-7 4M114 28l5 7M147 56l-8-1"/>
          <path d="M58 21q6 0 9 4 2-5 8-6m-31-5q4 0 6 3 2-3 5-4m22-5 5 2q1-3 5-4"/>
        </g>
      </>}
      {trees.map(([x,h]) =>
        <path key={x} transform={`translate(${x} 66) scale(${h/36})`} d="M0-36l-4 13 2-1-5 10 4-1-6 11 7-2v6h4v-6l7 2-6-11 4 1-5-10 2 1Z"/>)}
    </svg>
  </h2>;
}
