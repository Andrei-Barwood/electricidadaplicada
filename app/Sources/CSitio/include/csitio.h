#ifndef CSITIO_H
#define CSITIO_H

// El sitio completo, incrustado al compilar. Lo arma app/empaquetar.rb y lo lee Sitio.swift.
const unsigned char *ea_sitio(void);
unsigned long ea_sitio_largo(void);

#endif
