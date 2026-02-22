from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0004_password_reset_otp'),
    ]

    operations = [
        migrations.AddField(
            model_name='user',
            name='avatar',
            field=models.ImageField(blank=True, null=True, upload_to='avatars/'),
        ),
    ]
