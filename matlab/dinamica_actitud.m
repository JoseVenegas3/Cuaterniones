function dx = dinamica_actitud(t, x, P)
%DINAMICA_ACTITUD Derivada del estado x = [q(4); w(3); h(3)].
q = x(1:4); w = x(5:7); h = x(8:10);
[B, r, rhat] = ambiente(t, P);
B_b = matriz_actitud(q) * B;
[Lp, mp] = ley_control(q, w, B_b, P);
[Lr, Lm] = actuadores(Lp, mp, h, B_b, P);
L_ext = Lm + gradiente_gravedad(q, rhat, r, P);
dq = 0.5 * producto_q([w; 0], q);
dw = P.J \ (L_ext + Lr - cross(w, P.J*w + h));
dx = [dq; dw; -Lr];
end
