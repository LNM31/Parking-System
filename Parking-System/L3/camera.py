from picamera2 import Picamera2
import time

camera = Picamera2()
camera.configure(camera.create_still_configuration())
camera.start()
time.sleep(2)

while True:
	key = input("> ").strip().lower()
	
	if key == 'p':
		path = "/home/ladsrpi/Desktop/poza.jpg"
		camera.capture_file(path)
		print(f"Picture saved at {path}")
	elif key == 'q':
		print("Existing..")
		break
		
camera.stop()		
		
		
