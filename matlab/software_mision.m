function [S, L, m] = software_mision(S, k, y, h, P) %#codegen
%SOFTWARE_MISION Un ciclo del software de vuelo: estima, decide el modo y controla.
%   Solo usa mediciones (y), el momento de las ruedas (h), la hora y la órbita.
t = k*P.Ts; [B, ~, ~, ~, elevacion] = entorno_mision(t, P); nB = norm(B); rB = B/nB;
sMag = P.magSigma/nB; wGiro = y(1:3); luz = y(14) ~= 0;
% --- Estimador, con vigilancia de residuos ---
if S.listo
    [S.q, S.beta, S.C, S.w, S.nis] = mekf(S.q, S.beta, S.C, y, B, P);
    if S.nis > 40, S.malos = S.malos + 1; else, S.malos = 0; end
    if P.vigilancia ~= 0 && S.malos >= 5
        S.C = diag([deg2rad(10)^2*ones(1,3), deg2rad(1)^2*ones(1,3)]); S.malos = 0;
    end
end
% --- Modos de vuelo ---
antes = S.modo;
if S.modo == 0 && norm(wGiro) < P.umbralFrenado && luz
    b = y(4:6)/norm(y(4:6)); s = y(7:9);
    S.q = metodo_q([s b], [P.sol rB], [1/P.solSigma^2; 1/sMag^2]);
    F = (eye(3) - s*s')/P.solSigma^2 + (eye(3) - b*b')/sMag^2;
    S.C = [inv(F), zeros(3); zeros(3), P.sigmaSesgo0^2*eye(3)];
    S.beta = zeros(3,1); S.w = wGiro; S.nis = 0; S.listo = true; S.modo = 1;
elseif S.modo == 1 && elevacion > 0, S.modo = 2;
elseif S.modo == 2 && elevacion <= 0, S.modo = 1;
end
if S.modo ~= antes, S.tModo = t; S.perdidos = 0; end
qr = [0;0;0;1]; wr = zeros(3,1); ar = zeros(3,1); dq = qr;
if S.modo == 1 || S.modo == 2
    [qr, wr, ar] = referencia_mision(S.modo, t, P);
    dq = producto_q(S.q, [-qr(1:3); qr(4)]);
    if t - S.tModo > 180 && 2*acos(min(1, abs(dq(4)))) > deg2rad(10), S.perdidos = S.perdidos + 1;
    else, S.perdidos = 0; end
    if P.vigilancia ~= 0 && S.perdidos >= 60, S.modo = 3; S.tModo = t; end
end
% --- Control ---
b = y(4:6)/norm(y(4:6)); L = zeros(3,1); m = zeros(3,1);
if S.modo == 1 || S.modo == 2
    sg = 1; if dq(4) < 0, sg = -1; end
    wc = limitar(sg*P.wn/P.zeta*dq(1:3), P.giroMax);          % reorienta sin pasar de giroMax
    if P.descarga ~= 0, m = limitar(P.kDescarga/nB*cross(h, b), P.dipoloMax); end
    L = P.J*(ar - 2*P.zeta*P.wn*(S.w - wr + wc)) + cross(S.w, P.J*S.w + h) - cross(m, nB*y(4:6));
else
    w = wGiro; if S.listo, w = S.w; end
    m = limitar(P.kFrenado/nB*cross(w, b), P.dipoloMax);      % frenado magnético
end
end

function v = limitar(v, tope)
n = norm(v); if n > tope, v = v*tope/n; end
end
