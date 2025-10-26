from django.http import HttpResponse

def hello_world_view(_):
    return HttpResponse("Hello, World")