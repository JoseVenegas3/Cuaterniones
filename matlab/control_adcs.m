function L = control_adcs(q, w, qE, wE, qT, qQ, wGiro, h, P) %#codegen
%CONTROL_ADCS Ley de control con la fuente de actitud elegida en P.fuente.
switch P.fuente
    case 0, qc = q;  wc = w;
    case 1, qc = qT; wc = wGiro;
    case 2, qc = qQ; wc = wGiro;
    otherwise, qc = qE; wc = wE;
end
L = actuadores(ley_control(qc, wc, [0;0;1], P), zeros(3,1), h, [0;0;1], P);
end
