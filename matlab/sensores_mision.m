function [m, beta] = sensores_mision(k, q, w, giro, beta, z, P) %#codegen
%SENSORES_MISION Mediciones de la misión, con las fallas de sensores.
t = k*P.Ts; [B, rhat, ~, ~, ~, luz] = entorno_mision(t, P);
[m, beta] = medir(k, q, w, giro, beta, z, B, P.sol, luz, P);
if P.encandila ~= 0 && ~rastreador_ve(q, rhat, luz, P), m(15) = 0; end
if t >= P.tFalla
    if P.falla == 2, m(2) = m(2) + P.saltoSesgo; end      % salta el sesgo en y
    if P.falla == 3, m(15) = 0; end                       % rastreador ciego
end
end
