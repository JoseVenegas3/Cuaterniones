function L = gradiente_gravedad(q, rhat, r, P) %#codegen
%GRADIENTE_GRAVEDAD L = 3 mu/r^3 * n x (J n), con n al nadir en ejes del cuerpo.
L = zeros(3,1);
if P.gradiente ~= 0
    n = matriz_actitud(q) * (-rhat);
    L = 3*P.mu/r^3 * cross(n, P.J*n);
end
end
