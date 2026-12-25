% Construye los modelos y exporta sus diagramas a documentos/img.
raiz = fileparts(fileparts(mfilename('fullpath')));
addpath(fullfile(raiz, 'matlab')); construir_modelo();
img = fullfile(raiz, 'documentos', 'img'); if ~isfolder(img), mkdir(img); end
P = cargar_mision(); load_system('actitud_satelite'); load_system('adcs_completo'); load_system('mision_completa');
for s = {'actitud_satelite', 'simulink-general'; 'actitud_satelite/Dinámica', 'simulink-dinamica'
         'actitud_satelite/Cinemática', 'simulink-cinematica'; 'adcs_completo', 'simulink-adcs'; 'mision_completa', 'simulink-mision'}'
    print(['-s' s{1}], '-dpng', '-r110', fullfile(img, [s{2} '.png']));
end
close_system('mision_completa', 0); close_system('actitud_satelite', 0); close_system('adcs_completo', 0);
