function [L_rueda, L_mag] = actuadores(L_pedido, m_pedido, h, B_b, P) %#codegen
%ACTUADORES Límites físicos: torque y momento de ruedas, dipolo de magnetorques.
L_rueda = min(max(L_pedido, -P.torqueMaxRueda), P.torqueMaxRueda);
llena = abs(h) >= P.momentoMaxRueda & -L_rueda.*h > 0;   % hdot = -L_rueda
L_rueda(llena) = 0;
m = m_pedido;
if norm(m) > P.dipoloMax, m = m * P.dipoloMax/norm(m); end
L_mag = cross(m, B_b);
end
