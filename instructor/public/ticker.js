// Browsers slow down the timers of a tab in the background, but not those of a worker. The recording needs even
// ticks, also while the instructor shows another window.
let timer;
onmessage = ({ data: milliseconds }) => {
  clearInterval(timer);
  if (milliseconds) timer = setInterval(() => postMessage(0), milliseconds);
};
