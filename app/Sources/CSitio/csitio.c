#include "csitio.h"
#include "sitio_largo.h" // lo genera empaquetar.rb: al cambiar el sitio, cambia y obliga a recompilar

#ifdef __APPLE__
#define SECCION ".section __TEXT,__const\n"
#define NOMBRE "_ea_sitio_datos"
#else
#define SECCION ".section .rodata\n"
#define NOMBRE "ea_sitio_datos"
#endif

__asm__(SECCION ".globl " NOMBRE "\n.p2align 4\n" NOMBRE ":\n.incbin \"sitio.bin\"\n.text\n");

extern const unsigned char ea_sitio_datos[];

const unsigned char *ea_sitio(void) { return ea_sitio_datos; }
unsigned long ea_sitio_largo(void) { return EA_SITIO_LARGO; }
