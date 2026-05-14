import subprocess

def main():
    subprocess.run(["uv", "run", "L3/camera.py"])
    subprocess.run(["uv", "run", "L3/img_rec.py"])


if __name__ == "__main__":
    main()
