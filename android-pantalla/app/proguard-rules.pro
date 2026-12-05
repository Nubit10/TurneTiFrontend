# La app no usa reflexion ni serializacion: con las reglas por defecto de
# Android basta. Los receptores y la actividad los conserva el manifiesto.

# El puente de voz (VozDelTelevisor) lo llama JavaScript por nombre: R8 no
# puede renombrar ni quitar sus metodos. Las reglas por defecto ya lo cubren;
# se deja escrito para no depender de ellas.
-keepclassmembers class co.hospital.turnostv.VozDelTelevisor {
    @android.webkit.JavascriptInterface <methods>;
}
