from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0002_phone_and_invites'),
    ]

    operations = [
        migrations.AddField(
            model_name='session',
            name='signature',
            field=models.TextField(blank=True, null=True),
        ),
    ]
