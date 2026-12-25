function [L, m] = actuadores_mision(t, L, m, h, P) %#codegen
%ACTUADORES_MISION Límites y fallas de ruedas y magnetorques.
L = min(max(L, -P.torqueMaxRueda), P.torqueMaxRueda);
L(abs(h) >= P.momentoMaxRueda & -L.*h > 0) = 0;
if t >= P.tFalla
    if P.falla == 1, L(2) = 0; end
    if P.falla == 4, m = zeros(3,1); end
end
end
