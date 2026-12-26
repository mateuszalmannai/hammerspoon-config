// Draws the Pareto chart in place of the script's own drawParetoChart, which
// cuts off long group names and draws labels over each other. The spoon adds
// this file to the page after that script (files.toolPage).
//
//   - the chart is as wide as its box, and sharp on Retina screens
//   - the margins are made to fit the group names, slanted if they need it
//   - scores are under the bars, where the line and its percentages never are
//   - percentages have a dark background, to be readable on any bar
ParetoAnalyzer.prototype.drawParetoChart = function () {
  const FONT = '-apple-system, BlinkMacSystemFont, sans-serif';
  const TEXT = '#e5e7eb', AXIS = 'rgba(255, 255, 255, 0.3)', GRID = 'rgba(255, 255, 255, 0.1)';
  const LINE = '#f59e0b', THRESHOLD = '#ff6b6b', DARK = 'rgba(24, 24, 27, 0.9)';
  const PLOT_HEIGHT = 300, TOP = 64, RIGHT = 56, MIN_LEFT = 56, MAX_BAR = 120;
  const MAX_NAME = 240, NAMES_BELOW = 34;   // px: longest name, and its distance from the axis
  const SLANT = Math.SQRT1_2;               // sin and cos of 45°

  const canvas = this.paretoChart, ctx = canvas.getContext('2d');
  const groups = this.sortGroupsByScore().filter(g => g.score > 0);
  if (!groups.length) { ctx.clearRect(0, 0, canvas.width, canvas.height); return; }

  const box = canvas.parentElement, style = getComputedStyle(box);
  const width = Math.max(400,
    Math.floor(box.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)));

  // group names, shortened only if they are very long
  const nameFont = `12px ${FONT}`;
  ctx.font = nameFont;
  const measure = text => ctx.measureText(text).width;
  const names = groups.map(g => {
    let name = g.name;
    if (measure(name) > MAX_NAME) {
      const chars = [...name];
      while (chars.length && measure(chars.join('') + '…') > MAX_NAME) chars.pop();
      name = chars.join('').trimEnd() + '…';
    }
    return { name, width: measure(name) };
  });
  const longest = Math.max(...names.map(n => n.width));
  const slanted = longest > (width - MIN_LEFT - RIGHT) / groups.length - 12;

  // a slanted name reaches left of its bar: widen the margin until all fit
  let left = MIN_LEFT;
  if (slanted) names.forEach((n, i) => {
    const across = (i + 0.5) / groups.length;
    left = Math.max(left, (n.width * SLANT + 12 - (width - RIGHT) * across) / (1 - across));
  });
  const bottom = NAMES_BELOW + (slanted ? longest * SLANT + 12 : 12);
  const height = Math.ceil(TOP + PLOT_HEIGHT + bottom);

  // setting the size also clears the canvas
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.style.width = width + 'px';   // the height follows (height: auto)
  ctx.scale(scale, scale);

  const right = width - RIGHT, base = TOP + PLOT_HEIGHT;
  const slot = (right - left) / groups.length;
  const barWidth = Math.min(slot * 0.85, MAX_BAR);
  const centre = i => left + (i + 0.5) * slot;
  const percentY = percent => base - percent / 100 * PLOT_HEIGHT;
  const text = (string, x, y, { font = `12px ${FONT}`, color = TEXT, align = 'center' } = {}) => {
    ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.fillText(string, x, y);
  };
  const line = (points, color, lineWidth, dash = []) => {
    ctx.strokeStyle = color; ctx.lineWidth = lineWidth; ctx.lineJoin = 'round'; ctx.setLineDash(dash);
    ctx.beginPath(); points.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.stroke(); ctx.setLineDash([]);
  };

  text('Pareto Chart', width / 2, 14, { font: `600 16px ${FONT}` });

  // score axis, in steps of 1, 2 or 5 (× 10, 100, ...) so that no value repeats
  const maxScore = Math.max(...groups.map(g => g.score));
  const power = 10 ** Math.floor(Math.log10(maxScore / 5));
  let step = [1, 2, 5, 10].map(n => n * power).find(s => maxScore / s <= 5);
  if (groups.every(g => Number.isInteger(g.score))) step = Math.max(1, step);
  const decimals = Math.max(0, -Math.floor(Math.log10(step)));
  for (let n = 0; n * step <= maxScore * 1.0001; n++) {
    const y = base - n * step / maxScore * PLOT_HEIGHT;
    line([[left, y], [right, y]], n ? GRID : AXIS, 1);
    text((n * step).toFixed(decimals), left - 10, y, { align: 'right' });
  }
  line([[left, TOP], [left, base]], AXIS, 1);

  groups.forEach((g, i) => {
    const barHeight = g.score / maxScore * PLOT_HEIGHT;
    ctx.fillStyle = g.isPriority ? g.color : '#6b7280';
    ctx.fillRect(centre(i) - barWidth / 2, base - barHeight, barWidth, barHeight);

    ctx.font = `600 12px ${FONT}`;
    if (measure(String(g.score)) < slot) text(String(g.score), centre(i), base + 14, { font: ctx.font });

    ctx.save();
    ctx.translate(centre(i), base + NAMES_BELOW);
    if (slanted) ctx.rotate(-Math.PI / 4);
    text(names[i].name, 0, 0, { font: nameFont, align: slanted ? 'right' : 'center' });
    ctx.restore();
  });

  const thresholdY = percentY(this.paretoThreshold);
  line([[left, thresholdY], [right, thresholdY]], THRESHOLD, 2, [5, 5]);
  text(`${this.paretoThreshold}%`, right + 8, thresholdY,
    { font: `600 12px ${FONT}`, color: THRESHOLD, align: 'left' });

  // the cumulative line, edged so that it shows on a bar of the same colour
  const points = groups.map((g, i) => [centre(i), percentY(g.cumulativePercentage)]);
  line(points, DARK, 6);
  line(points, LINE, 3);
  points.forEach(([x, y]) => {
    ctx.beginPath(); ctx.arc(x, y, 4, 0, 2 * Math.PI);
    ctx.fillStyle = LINE; ctx.fill();
    ctx.strokeStyle = DARK; ctx.lineWidth = 1.5; ctx.stroke();
  });

  // its percentages, from the last (100%) back; with many groups, those that
  // would cover one already drawn are left out (the table below has them all)
  const labelFont = `600 12px ${FONT}`, drawn = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const label = `${groups[i].cumulativePercentage.toFixed(1)}%`;
    ctx.font = labelFont;
    const w = measure(label) + 10, h = 18, [x, pointY] = points[i], y = pointY - 18;
    if (drawn.some(d => Math.abs(d.x - x) < (d.w + w) / 2 + 2 && Math.abs(d.y - y) < h + 2)) continue;
    drawn.push({ x, y, w });
    ctx.fillStyle = DARK;
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 5); ctx.fill();
    text(label, x, y, { font: labelFont, color: LINE });
  }
};
