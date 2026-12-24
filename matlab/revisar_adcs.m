function revisar_adcs(P)
%REVISAR_ADCS Avisa de parámetros que darían un resultado sin sentido.
N = round(P.duracion/P.Ts) + 1;
if P.eclipseDesde <= 0 && P.eclipseHasta > 0
    error('revisar_adcs:eclipse', 'El eclipse no puede empezar en t = 0: sin Sol no hay actitud inicial.');
end
if size(P.ruido, 1) < N
    error('revisar_adcs:ruido', 'P.ruido tiene %d filas y se necesitan %d. Usa P.ruido = randn(%d, 15).', size(P.ruido, 1), N, N);
end
end
