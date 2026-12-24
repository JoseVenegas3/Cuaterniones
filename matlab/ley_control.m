function [L_pedido, m_pedido] = ley_control(q, w, B_b, P) %#codegen
%LEY_CONTROL Lo que el software de vuelo pide a los actuadores.
%   modo 1: frenado magnético,  m = (k/|B|) w x b
%   modo 2: realimentación del cuaternión,  L = -kp*signo*dq(1:3) - kd*w
L_pedido = zeros(3,1); m_pedido = zeros(3,1);
if P.modo == 1
    m_pedido = P.k/norm(B_b) * cross(w, B_b/norm(B_b));
elseif P.modo == 2
    dq = producto_q(q, [-P.qRef(1:3); P.qRef(4)]);
    signo = 1;
    if P.caminoCorto ~= 0 && dq(4) < 0, signo = -1; end
    L_pedido = -P.kp*signo*dq(1:3) - P.kd*w;
end
end
