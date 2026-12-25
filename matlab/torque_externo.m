function L = torque_externo(t, q, m, P) %#codegen
%TORQUE_EXTERNO Gradiente de gravedad y torque magnético (magnetorques y dipolo residual).
[B, rhat] = entorno_mision(t, P);
L = gradiente_gravedad(q, rhat, P.r, P) + cross(m + P.dipoloResidual, matriz_actitud(q)*B);
end
