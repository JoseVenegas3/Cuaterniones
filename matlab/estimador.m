function [q, beta, C, w, qT, qQ] = estimador(q, beta, C, qT, qQ, m, k, P) %#codegen
%ESTIMADOR Ciclo completo: TRIAD, método q y MEKF con las mismas mediciones.
B = ambiente(k*P.Ts, P); nB = norm(B); rB = B/nB;
bMag = m(4:6)/norm(m(4:6)); bSol = m(7:9); sMag = P.magSigma/nB;
if m(14) ~= 0                            % sin Sol, los métodos estáticos se congelan
    qT = triad(bSol, bMag, P.sol, rB);
    qQ = metodo_q([bSol bMag], [P.sol rB], [1/P.solSigma^2; 1/sMag^2]);
end
if k == 0
    F = (eye(3) - bSol*bSol')/P.solSigma^2 + (eye(3) - bMag*bMag')/sMag^2;
    q = qQ; beta = zeros(3,1); w = m(1:3);
    C = [inv(F), zeros(3); zeros(3), P.sigmaSesgo0^2*eye(3)];
else
    [q, beta, C, w] = mekf(q, beta, C, m, k, P);
end
end
