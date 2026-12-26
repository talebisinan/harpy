export const STYLES = `
:host { all: initial; color-scheme: light dark; }
* { box-sizing: border-box; }
button, input { font: inherit; color: inherit; background: light-dark(#fff, #26282d); border: 1px solid light-dark(#c9ccd3, #484c55); border-radius: 6px; padding: 3px 10px; }
button { cursor: pointer; }
:focus-visible { outline: 2px solid light-dark(#2563eb, #7ba7ff); outline-offset: 1px; }
.open, section { position: fixed; z-index: 2147483647; font: 13px/1.5 system-ui, sans-serif; color: light-dark(#1d1f24, #e8e9ec); }
.open { left: 12px; bottom: 12px; box-shadow: 0 1px 4px #0003; }
section { inset: auto 0 0; height: min(45vh, 420px); display: flex; flex-direction: column; background: light-dark(#fff, #1a1c20); border-top: 1px solid light-dark(#c9ccd3, #484c55); box-shadow: 0 -2px 12px #0002; }
header { display: flex; gap: 8px; align-items: center; padding: 8px 12px; border-bottom: 1px solid light-dark(#e4e6ea, #33363d); }
h2 { font-size: 13px; margin: 0; }
input { flex: 1; min-width: 0; max-width: 320px; margin-right: auto; }
ol, ul { list-style: none; margin: 0; padding: 0; }
ol { overflow: auto; flex: 1; }
ol > li { border-bottom: 1px solid light-dark(#eef0f3, #282b31); }
summary { display: flex; flex-wrap: wrap; gap: 2px 12px; align-items: baseline; padding: 4px 12px; cursor: pointer; }
summary:hover { background: light-dark(#f5f6f8, #22252a); }
time, .sender, .empty, p { color: light-dark(#5b606b, #a4a9b4); }
time, code, pre, del, ins, .summary { font-family: ui-monospace, monospace; font-size: 12px; }
.summary { flex: 1 1 200px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.status { font-size: 12px; padding: 0 7px; border-radius: 9px; color: light-dark(#17663a, #86d9a5); background: light-dark(#e1f5e8, #1b3a28); }
[data-status=refused] .status, [data-status=caught] .status { color: light-dark(#8a4b00, #f3c178); background: light-dark(#fdeed3, #43300f); }
[data-status=failed] .status, [data-status=error] .status { color: light-dark(#a11a1a, #ffa3a3); background: light-dark(#fde4e4, #4a1c1c); }
[data-status=running] .status { color: light-dark(#1f4fa8, #a3c3ff); background: light-dark(#e3ecfd, #1c2f52); }
details > :not(summary) { margin: 4px 12px 8px 24px; }
pre { white-space: pre-wrap; overflow-wrap: anywhere; padding: 6px 8px; border-radius: 6px; background: light-dark(#f5f6f8, #22252a); }
ul li { display: flex; flex-wrap: wrap; gap: 2px 8px; overflow-wrap: anywhere; padding: 1px 0; }
del, ins { text-decoration: none; min-width: 0; padding: 0 4px; border-radius: 3px; }
del { background: light-dark(#fde4e4, #4a1c1c); }
del::before { content: "− "; }
ins { background: light-dark(#e1f5e8, #1b3a28); }
ins::before { content: "+ "; }
.empty { padding: 4px 12px; }
`;
