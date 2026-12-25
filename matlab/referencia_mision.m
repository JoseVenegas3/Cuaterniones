function [q, w, a] = referencia_mision(modo, t, P) %#codegen
%REFERENCIA_MISION Actitud deseada, su velocidad y su aceleración.
qa = apuntar(modo, t - P.Ts, P); q = apuntar(modo, t, P); qc = apuntar(modo, t + P.Ts, P);
w1 = velocidad(qa, q, P.Ts); w2 = velocidad(q, qc, P.Ts);
w = (w1 + w2)/2; a = (w2 - w1)/P.Ts;
end

function q = apuntar(modo, t, P)
[~, ~, normal, vista] = entorno_mision(t, P);
if modo == 2, q = triad([0;0;1], [1;0;0], vista, normal);      % cámara (+z) al sitio
else, q = triad([1;0;0], [0;1;0], P.sol, normal); end          % paneles (+x) al Sol
end

function w = velocidad(a, b, Ts)
d = producto_q(b, [-a(1:3); a(4)]); s = 2; if d(4) < 0, s = -2; end
w = s/Ts*d(1:3);
end
