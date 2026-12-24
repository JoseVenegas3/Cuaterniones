function S = simular_adcs(P)
%SIMULAR_ADCS Lazo completo en MATLAB puro: planta continua y software a 1/P.Ts Hz.
revisar_adcs(P);
N = round(P.duracion/P.Ts); sub = round(P.Ts/P.paso);
x = [P.q0; P.w0; zeros(6,1)];            % q, w, h, integral de w
beta = zeros(3,1); qE = [0;0;0;1]; bE = zeros(3,1); C = eye(6); qT = qE; qQ = qE;
S.t = (0:N)'*P.Ts;
for n = {'q',4; 'w',3; 'h',3; 'q_est',4; 'beta',3; 'beta_est',3; 'sigma',6; 'q_triad',4; 'q_q',4}'
    S.(n{1}) = zeros(N+1, n{2});
end
for k = 0:N
    [m, beta] = sensores(k, x(1:4), x(5:7), x(11:13), beta, P.ruido(k+1,:)', P);
    [qE, bE, C, wE, qT, qQ] = estimador(qE, bE, C, qT, qQ, m, k, P);
    L = control_adcs(x(1:4), x(5:7), qE, wE, qT, qQ, m(1:3), x(8:10), P);
    i = k + 1;
    S.q(i,:) = x(1:4); S.w(i,:) = x(5:7); S.h(i,:) = x(8:10); S.q_est(i,:) = qE; S.beta(i,:) = beta;
    S.beta_est(i,:) = bE; S.sigma(i,:) = sqrt(diag(C)); S.q_triad(i,:) = qT; S.q_q(i,:) = qQ;
    x(11:13) = 0;
    for j = 0:sub-1, x = rk4(k*P.Ts + j*P.paso, x, L, P); end
end
end

function x = rk4(t, x, L, P)
d = P.paso;
k1 = planta(t, x, L, P); k2 = planta(t+d/2, x+d/2*k1, L, P);
k3 = planta(t+d/2, x+d/2*k2, L, P); k4 = planta(t+d, x+d*k3, L, P);
x = x + d/6*(k1 + 2*k2 + 2*k3 + k4);
x(1:4) = x(1:4)/norm(x(1:4));
end

function dx = planta(t, x, L, P)
[~, r, rhat] = ambiente(t, P); w = x(5:7);
Lg = gradiente_gravedad(x(1:4), rhat, r, P);
dx = [0.5*producto_q([w;0], x(1:4)); P.J\(Lg + L - cross(w, P.J*w + x(8:10))); -L; w];
end
