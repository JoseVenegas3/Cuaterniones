#!/usr/bin/env bash
# Genera el proyecto ADCS_6U y las imágenes de sus diagramas con tu Capella, sin modificarla.
# Uso, en Git Bash: herramientas/capella/generar.sh "C:/ruta/a/capella" [carpeta de trabajo nueva]
# No borra nada: la carpeta de trabajo no debe existir todavía.
set -euo pipefail
CAPELLA=$(cygpath -m "${1:?Falta la carpeta de Capella}")
AQUI=$(cygpath -m "$(cd "$(dirname "$0")" && pwd)")
T="${2:-$(mktemp -u)}"
[ -e "$T" ] && { echo "Ya existe $T: indica una carpeta nueva"; exit 1; }
mkdir -p "$T"/{clases,config/org.eclipse.equinox.simpleconfigurator,salida,imagenes}
T=$(cygpath -m "$T")
JAVA="$CAPELLA/jre/bin"

# 1. Compilar el complemento
CP=$(ls "$CAPELLA"/plugins/org.polarsys.{capella,kitalpha}*.jar "$CAPELLA"/plugins/org.eclipse.{emf,sirius,core,equinox,osgi,swt,ui,jface,gmf,gef,draw2d}*.jar | grep -v '\.source_' | tr '\n' ';')
printf '%s\n' "-encoding UTF-8 -proc:none -nowarn --release 17" "-cp \"$CP\"" "-d \"$T/clases\"" > "$T/javac.txt"
"$JAVA/javac" "@$T/javac.txt" "$AQUI"/src/adcs/capella/*.java
"$JAVA/jar" -cfm "$T/adcs.capella_1.0.0.jar" "$AQUI/META-INF/MANIFEST.MF" -C "$T/clases" . -C "$AQUI" plugin.xml

# 2. Una configuración aparte que apunta a los complementos de Capella y suma el nuestro
INFO=org.eclipse.equinox.simpleconfigurator/bundles.info
sed "s#,plugins/#,file:/$CAPELLA/plugins/#" "$CAPELLA/configuration/$INFO" > "$T/config/$INFO"
echo "adcs.capella,1.0.0,file:/$T/adcs.capella_1.0.0.jar,4,false" >> "$T/config/$INFO"
sed -E "s#^osgi.framework=.*(org.eclipse.osgi_[^/]*)#osgi.framework=file\\\\:/$CAPELLA/plugins/\1#; /^eclipse.p2/d; /^osgi.splashPath/d" "$CAPELLA/configuration/config.ini" > "$T/config/config.ini"
cp "$CAPELLA"/configuration/{logback.xml,ReportConfiguration.xml} "$T/config/"

# 3. Generar
"$JAVA/java" -Xmx3000m -Xss4m -Dfile.encoding=UTF-8 -Dstdout.encoding=UTF-8 -Dlogback.configurationFile="$T/config/logback.xml" \
  -Dosgi.requiredJavaVersion=17 -Dosgi.dataAreaRequiresExplicitInit=true -Dadcs.salida="$T/salida" -Dadcs.imagenes="$T/imagenes" \
  -jar "$(ls "$CAPELLA"/plugins/org.eclipse.equinox.launcher_*.jar)" -nosplash -consoleLog \
  -install "file:/$CAPELLA/" -configuration "file:/$T/config/" -data "$T/espacio" \
  -application org.polarsys.capella.core.commandline.core -appid adcs.capella.generar > "$T/registro.txt" 2>&1 || { tail -40 "$T/registro.txt"; exit 1; }
sed -i '0,/<svg /s//<svg style="background:#fff" /' "$T"/imagenes/*.svg # sin fondo no se leen en modo oscuro
grep -E "modelo armado|nodos|LISTO|sin ubicar|VALIDACI|regla|Exception" "$T/registro.txt"
echo "Resultado en $T"
