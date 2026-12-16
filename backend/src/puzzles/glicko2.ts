/**
 * Glicko-2 (Mark Glickman, 2012): http://www.glicko.net/glicko/glicko2.pdf
 * Используем для рейтинга задач: «соперник» — задача со своим рейтингом и RD.
 */
export interface Glicko {
  rating: number;
  rd: number;
  volatility: number;
}

export interface GlickoResult {
  rating: number;
  rd: number;
  score: number; // 1 — решил, 0 — нет
}

const SCALE = 173.7178;
const EPS = 0.000001;

export function updateGlicko(
  player: Glicko,
  results: GlickoResult[],
  tau = 0.5,
): Glicko {
  const mu = (player.rating - 1500) / SCALE;
  const phi = player.rd / SCALE;
  const sigma = player.volatility;

  if (results.length === 0) {
    const phiStar = Math.sqrt(phi * phi + sigma * sigma);
    return { rating: player.rating, rd: phiStar * SCALE, volatility: sigma };
  }

  const opp = results.map((r) => ({
    mu: (r.rating - 1500) / SCALE,
    phi: r.rd / SCALE,
    s: r.score,
  }));
  const g = (p: number) => 1 / Math.sqrt(1 + (3 * p * p) / (Math.PI * Math.PI));
  const E = (m: number, mj: number, pj: number) =>
    1 / (1 + Math.exp(-g(pj) * (m - mj)));

  let vInv = 0;
  let deltaSum = 0;
  for (const o of opp) {
    const e = E(mu, o.mu, o.phi);
    vInv += g(o.phi) ** 2 * e * (1 - e);
    deltaSum += g(o.phi) * (o.s - e);
  }
  const v = 1 / vInv;
  const delta = v * deltaSum;

  // Новая волатильность — метод Иллинойса
  const a = Math.log(sigma * sigma);
  const f = (x: number) =>
    (Math.exp(x) * (delta * delta - phi * phi - v - Math.exp(x))) /
      (2 * (phi * phi + v + Math.exp(x)) ** 2) -
    (x - a) / (tau * tau);
  let A = a;
  let B: number;
  if (delta * delta > phi * phi + v) {
    B = Math.log(delta * delta - phi * phi - v);
  } else {
    let k = 1;
    while (f(a - k * tau) < 0) k++;
    B = a - k * tau;
  }
  let fA = f(A);
  let fB = f(B);
  for (let i = 0; i < 100 && Math.abs(B - A) > EPS; i++) {
    const C = A + ((A - B) * fA) / (fB - fA);
    const fC = f(C);
    if (fC * fB <= 0) {
      A = B;
      fA = fB;
    } else {
      fA = fA / 2;
    }
    B = C;
    fB = fC;
  }
  const newSigma = Math.exp(A / 2);

  const phiStar = Math.sqrt(phi * phi + newSigma * newSigma);
  const newPhi = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v);
  const newMu = mu + newPhi * newPhi * deltaSum;

  return {
    rating: newMu * SCALE + 1500,
    rd: newPhi * SCALE,
    volatility: newSigma,
  };
}
