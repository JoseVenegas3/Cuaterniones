function S = simular_mision(P)
%SIMULAR_MISION Misión completa en MATLAB puro. Tarda más que la versión de Simulink.
N = round(P.duracion/P.Ts); sub = round(P.Ts/P.paso); d = P.paso;
x = [P.q0; P.w0; zeros(6,1)]; beta = zeros(3,1); E = estado_mision();
S = struct('t', (0:N)'*P.Ts, 'q', zeros(N+1,4), 'w', zeros(N+1,3), 'h', zeros(N+1,3), 'modo', zeros(N+1,1), ...
    'q_est', zeros(N+1,4), 'sigma', zeros(N+1,6), 'nis', zeros(N+1,1));
for k = 0:N
    t = k*P.Ts;
    [y, beta] = sensores_mision(k, x(1:4), x(5:7), x(11:13), beta, P.ruido(k+1,:)', P);
    [E, L, m] = software_mision(E, k, y, x(8:10), P);
    [L, m] = actuadores_mision(t, L, m, x(8:10), P);
    i = k + 1; S.q(i,:) = x(1:4); S.w(i,:) = x(5:7); S.h(i,:) = x(8:10); S.modo(i) = E.modo;
    S.q_est(i,:) = E.q; S.sigma(i,:) = sqrt(diag(E.C)); S.nis(i) = E.nis;
    x(11:13) = 0;
    for j = 0:sub-1
        s = t + j*d;
        k1 = planta(s, x, L, m, P); k2 = planta(s+d/2, x+d/2*k1, L, m, P);
        k3 = planta(s+d/2, x+d/2*k2, L, m, P); k4 = planta(s+d, x+d*k3, L, m, P);
        x = x + d/6*(k1 + 2*k2 + 2*k3 + k4); x(1:4) = x(1:4)/norm(x(1:4));
    end
end
end

function dx = planta(t, x, L, m, P)
w = x(5:7);
dx = [0.5*producto_q([w;0], x(1:4)); P.J\(torque_externo(t, x(1:4), m, P) + L - cross(w, P.J*w + x(8:10))); -L; w];
end
