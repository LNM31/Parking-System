#include <stdio.h>
#include <string.h>
#include <wiringPi.h>
#include <wiringSerial.h>
#include <unistd.h>

int main() {
  int serial_port;
  char dat;

  // Deschide portul serial
  if ((serial_port = serialOpen("/dev/ttyUSB0", 9600)) < 0) {
    fprintf(stderr, "Unable to open serial device");
    return 1;
  }

  // Inițializează WiringPi
  if (wiringPiSetup() == -1) {
    fprintf(stderr, "Unable to start wiringPi");
    return 1;
  }
  printf("Serial communication started on USB...\n");

  // Așteaptă 2 secunde pentru stabilizarea conexiunii
  delay(2000);

  // Buclă infinită
  while(1) {
    // TRIMITE DATE CĂTRE ARDUINO
    printf("Sending: Hello\n");
    serialPuts(serial_port, "Hello from Pi");

    // Așteaptă 1 secundă
    delay(1000);

    // CITEȘTE RĂSPUNSUL DE LA ARDUINO
    while (serialDataAvail(serial_port)) {
      dat = serialGetchar(serial_port);
      printf("%c", dat);
      fflush(stdout);
    }
  }
  
  return 0;
}