function [q, beta, C, w, nis] = mekf(q, beta, C, m, B, P) %#codegen
%MEKF Un ciclo del filtro de Kalman multiplicativo: propaga y actualiza.
%   Estado de error [dtheta; dbeta], con A_real = (I - [dtheta x]) A_estimada.
%   C es la covarianza 6x6. m viene de medir.m. B: campo inercial esperado.
%   nis: residuos al cuadrado, en unidades de lo esperado. Delata a un filtro que se engaña.
% --- Propagación con el giróscopo ---
dt = P.Ts; w = m(1:3) - beta; n = norm(w); a = n*dt; W = cruzm(w); I = eye(3);
if a > 1e-4
    s = sin(a)/n; c = (1-cos(a))/n^2; d = (a-sin(a))/n^3;
else
    s = dt*(1-a^2/6); c = dt^2/2*(1-a^2/12); d = dt^3/6*(1-a^2/20);
end
if n > 0, q = producto_q([w/n*sin(a/2); cos(a/2)], q); q = q/norm(q); end
F = [I - s*W + c*W^2, c*W - dt*I - d*W^2; zeros(3), I];
v2 = P.giroSigmaV^2; u2 = P.giroSigmaU^2;
C = F*C*F' + [(v2*dt + u2*dt^3/3)*I, -u2*dt^2/2*I; -u2*dt^2/2*I, u2*dt*I];
% --- Actualización: todas las medidas usan la misma linealización ---
x = zeros(6,1); nis = 0; A = matriz_actitud(q); nB = norm(B); e = 1/P.confianza;
h = A*B/nB;
[x, C, nis] = corregir(x, C, nis, cruzm(h), m(4:6) - h, (P.magSigma/nB*e)^2*ones(3,1));
if m(14) ~= 0
    h = A*P.sol;
    [x, C, nis] = corregir(x, C, nis, cruzm(h), m(7:9) - h, (P.solSigma*e)^2*ones(3,1));
end
if m(15) ~= 0
    dq = producto_q(m(10:13), [-q(1:3); q(4)]);
    if dq(4) < 0, dq = -dq; end
    [x, C, nis] = corregir(x, C, nis, I, 2*dq(1:3), (P.estSigma*e).^2);
end
% --- Reinicio ---
q = q + 0.5*producto_q([x(1:3); 0], q); q = q/norm(q);
beta = beta + x(4:6); w = w - x(4:6);
end

function [x, C, nis] = corregir(x, C, nis, H3, y, R)
H = [H3, zeros(3)];
S = H*C*H' + diag(R); K = C*H'/S; v = y - H*x;
nis = nis + v'*(S\v);
x = x + K*v;
M = eye(6) - K*H;
C = M*C*M' + K*diag(R)*K';           % forma de Joseph
end

function M = cruzm(v)
M = [0 -v(3) v(2); v(3) 0 -v(1); -v(2) v(1) 0];
end
